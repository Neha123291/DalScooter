import * as aws from "@pulumi/aws";

export const createSNSTopic = (name: string) => {
    return new aws.sns.Topic(name, {
        name: name,
        tags : {
            Project: 'DalScooter'
        }
    }
    );
}